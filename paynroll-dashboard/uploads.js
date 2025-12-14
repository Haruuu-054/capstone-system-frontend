// Initialize global variables if they don't exist
if (!window.currentUploadType) window.currentUploadType = "";
if (!window.selectedFile) window.selectedFile = null;
if (!window.completedRequirements) window.completedRequirements = 0;
if (!window.currentAdmissionId) window.currentAdmissionId = null;

// Initialize upload status tracking if not exists
if (!window.uploadStatus) {
  window.uploadStatus = {
    "2x2 Picture": { uploaded: false, progress: 0 },
    "Senior High Transcript": { uploaded: false, progress: 0 },
    "Good Moral": { uploaded: false, progress: 0 },
    "Medical Certificate": { uploaded: false, progress: 0 },
    "Birth Certificate": { uploaded: false, progress: 0 },
  };
}

console.log("Current upload type:", window.currentUploadType);
console.log("Selected file:", window.selectedFile);
console.log("Upload status:", window.uploadStatus);

// Supabase configuration
const supabaseUrl = "https://zlmrtqwyiqzcyhftplhz.supabase.co";
const supabaseKey =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpsbXJ0cXd5aXF6Y3loZnRwbGh6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDk1NTk2MzYsImV4cCI6MjA2NTEzNTYzNn0.1JUEPNsXEpEtvceV2z9lgDVhlLdPzYwgpQ48OU5ewsU";

(function ensureSupabaseClient() {
  if (window.supabase && typeof window.supabase.createClient === "function") {
    try {
      supabaseClient = window.supabase.createClient(supabaseUrl, supabaseKey);
      window.supabaseClient = supabaseClient;
      console.log("Supabase client initialized");
    } catch (e) {
      console.error("Failed to initialize Supabase client:", e);
    }
  } else {
    console.error(
      "Supabase JS library not found on window. Ensure the Supabase script is loaded before this file."
    );
  }
})();

console.log("Upload script loaded");
console.log("Current upload type from global:", window.currentUploadType);

// Helper to build a public URL with cache-busting for a given doc type
function buildDocumentPublicUrl(admissionId, docType, fileName) {
  const cfg = folderMap[docType];
  if (!cfg) return null;
  const folderPath = `applicant_${admissionId}/${cfg.folder}/${fileName}`;
  const { data } = supabaseClient.storage.from("uploads").getPublicUrl(folderPath);
  if (!data?.publicUrl) return null;
  const url = data.publicUrl;
  return `${url}${url.includes("?") ? "&" : "?"}t=${Date.now()}`;
}

// Helper: robust UUID fallback
function cryptoRandomUuid() {
  try {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
  } catch (_) {}
  return "id-" + Date.now() + "-" + Math.random().toString(16).slice(2);
}

// Helper: sanitize filename to just extension
function getSafeExtension(name) {
  const match = /\.[^\.]+$/.exec(name || "");
  return match ? match[0].toLowerCase() : "";
}

// Folder mapping for uploads bucket with allowed file types
const folderMap = {
  "2x2 Picture": {
    folder: "applicant_uploads_2x2",
    allowedTypes: ["image/jpeg", "image/png"],
    allowedExtensions: [".jpg", ".jpeg", ".png"],
  },
  "Senior High Transcript": {
    folder: "applicant_uploads_transcript",
    allowedTypes: ["image/jpeg", "image/png", "application/pdf"],
    allowedExtensions: [".jpg", ".jpeg", ".png", ".pdf"],
  },
  "Good Moral": {
    folder: "applicant_uploads_good_moral",
    allowedTypes: ["image/jpeg", "image/png", "application/pdf"],
    allowedExtensions: [".jpg", ".jpeg", ".png", ".pdf"],
  },
  "Medical Certificate": {
    folder: "applicant_uploads_medical_certificate",
    allowedTypes: ["image/jpeg", "image/png", "application/pdf"],
    allowedExtensions: [".jpg", ".jpeg", ".png", ".pdf"],
  },
  "Birth Certificate": {
    folder: "applicant_uploads_psa",
    allowedTypes: ["image/jpeg", "image/png", "application/pdf"],
    allowedExtensions: [".jpg", ".jpeg", ".png", ".pdf"],
  },
};

// Function to get admission_id for current user using email
async function getAdmissionIdForUser(user) {
  try {
    if (!user) {
      console.error("getAdmissionIdForUser: no user provided");
      return null;
    }
    const email = (user.email || "").toLowerCase();
    console.log("Fetching admission ID for user email:", email);

    if (email) {
      // Query the form_responses table by email
      const { data, error } = await supabaseClient
        .from("form_responses")
        .select("admission_id")
        .eq("email", email)
        .maybeSingle();

      if (error) {
        console.error("Error fetching admission ID by email:", error);
      } else if (data && data.admission_id) {
        console.log("Found admission ID by email:", data.admission_id);
        return data.admission_id;
      }
    }

    // Alternative query: latest record by timestamp
    const { data: altData, error: altError } = await supabaseClient
      .from("form_responses")
      .select("admission_id")
      .order("timestamp", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (altError) {
      console.error("Alternative query error:", altError);
      return null;
    }
    if (altData && altData.admission_id) {
      console.log(
        "Found admission ID from alternative query:",
        altData.admission_id
      );
      return altData.admission_id;
    }

    console.warn("No admission ID found for user");
    return null;
  } catch (error) {
    console.error("Exception in getAdmissionIdForUser:", error);
    return null;
  }
}

// Function to get or create admission ID
async function ensureAdmissionId() {
  if (window.currentAdmissionId) {
    return window.currentAdmissionId;
  }
  if (!supabaseClient) {
    console.error("Supabase client not initialized.");
    return null;
  }
  const {
    data: { user },
    error: authError,
  } = await supabaseClient.auth.getUser();
  if (authError || !user) {
    console.error("No authenticated user or auth error:", authError);
    return null;
  }

  // Try to get admission ID from database
  const admissionId = await getAdmissionIdForUser(user);
  if (admissionId) {
    window.currentAdmissionId = admissionId;
    return admissionId;
  }

  // If no admission ID found, do NOT use user ID as fallback
  console.error("No admission ID found for user. Upload aborted.");
  return null;
}

// Wrap top-level await in an async function
async function startAdmissionCheck() {
  const admissionId = await ensureAdmissionId();
  if (!admissionId) {
    showAlert(
      "error",
      "Could not determine admission ID. Please complete your registration first."
    );
    return;
  }
  // ...rest of your code that depends on admissionId...
}

// Do NOT call startAdmissionCheck() immediately here; call it after client init in initializeUploadSystem

// Check Supabase storage for existing files
async function checkExistingFiles() {
  try {
    if (!supabaseClient) {
      console.log("Supabase client not ready");
      return;
    }
    // Get current user
    const {
      data: { user },
      error: authError,
    } = await supabaseClient.auth.getUser();
    if (authError || !user) {
      console.log("No authenticated user found");
      return;
    }

    console.log("Checking existing files for user:", user.id);

    // Reset upload status
    Object.keys(folderMap).forEach((docType) => {
      window.uploadStatus[docType] = window.uploadStatus[docType] || {
        uploaded: false,
        progress: 0,
      };
      window.uploadStatus[docType].uploaded = false;
      window.uploadStatus[docType].progress = 0;
    });

    // Get or create admission ID
    const admissionId = await ensureAdmissionId();
    if (!admissionId) {
      console.error("Could not get admission ID");
      return;
    }

    // Check each document type
    for (const [docType, config] of Object.entries(folderMap)) {
      try {
        // Use applicant folder structure
        const folderPath = `applicant_${admissionId}/${config.folder}`;
        console.log(`Checking folder: ${folderPath}`);

        // List files in the applicant's folder for this document type
        const { data: files, error } = await supabaseClient.storage
          .from("uploads")
          .list(folderPath, {
            limit: 100,
            offset: 0,
            sortBy: { column: "name", order: "asc" },
          });

        if (error) {
          console.error(`Error checking files for ${docType}:`, error);
          continue;
        }

        // If files exist, mark as uploaded
        if (files && files.length > 0) {
          console.log(`Found ${files.length} files for ${docType}:`, files);
          window.uploadStatus[docType].uploaded = true;

          // Update status element
          const statusId =
            docType.toLowerCase().replace(/\s+/g, "-") + "-status";
          const statusElement = document.getElementById(statusId);
          if (statusElement) {
            statusElement.classList.remove("text-red-500");
            statusElement.classList.add("text-green-600");
            statusElement.innerHTML =
              '<i class="fas fa-check-circle mr-1"></i> Uploaded';
          }
        } else {
          console.log(`No files found for ${docType}`);
        }
      } catch (error) {
        console.error(`Error processing ${docType}:`, error);
      }
    }

    // Update completed requirements count
    window.completedRequirements = Object.keys(folderMap).filter(
      (docType) => window.uploadStatus[docType]?.uploaded
    ).length;

    // Save to localStorage for faster subsequent loads
    saveUploadStatus();

    // Update UI
    if (typeof updateButtonStates === "function") {
      updateButtonStates();
    }
    if (typeof updateProgress === "function") {
      updateProgress();
    }

    console.log("Updated upload status:", window.uploadStatus);
    console.log("Completed requirements:", window.completedRequirements);
  } catch (error) {
    console.error("Error checking existing files:", error);
    // Fallback to localStorage if Supabase check fails
    loadUploadStatusFromLocalStorage();
  }
}

// Load upload status from localStorage (fallback method)
function loadUploadStatusFromLocalStorage() {
  const savedStatus = localStorage.getItem("uploadStatus");
  if (savedStatus) {
    try {
      window.uploadStatus = JSON.parse(savedStatus);
      console.log(
        "Loaded upload status from localStorage:",
        window.uploadStatus
      );

      // Update completed requirements count
      window.completedRequirements = Object.keys(folderMap).filter(
        (docType) => window.uploadStatus[docType]?.uploaded
      ).length;

      // Update UI if on dashboard
      if (typeof updateButtonStates === "function") {
        updateButtonStates();
      }
      if (typeof updateProgress === "function") {
        updateProgress();
      }
    } catch (e) {
      console.error("Error loading upload status:", e);
    }
  }
}

// Enhanced load upload status function that checks Supabase first
async function loadUploadStatus() {
  console.log("Loading upload status...");

  // First try to check Supabase for actual files
  try {
    await checkExistingFiles();
  } catch (error) {
    console.error(
      "Failed to check Supabase files, falling back to localStorage:",
      error
    );
    loadUploadStatusFromLocalStorage();
  }
}

// Save upload status to localStorage
function saveUploadStatus() {
  try {
    const toSave = {};
    Object.keys(folderMap).forEach((docType) => {
      const v = window.uploadStatus[docType] || {
        uploaded: false,
        progress: 0,
      };
      const p = Math.max(0, Math.min(100, Number(v.progress) || 0));
      toSave[docType] = { uploaded: !!v.uploaded, progress: p };
    });
    localStorage.setItem("uploadStatus", JSON.stringify(toSave));
    console.log("Saved upload status to localStorage");
  } catch (e) {
    console.error("Error saving upload status:", e);
  }
}

// Update button text based on upload status
function updateButtonText(docType) {
  const buttonId = docType.toLowerCase().replace(/\s+/g, "-") + "-button";
  const button = document.getElementById(buttonId);

  if (button) {
    if (window.uploadStatus[docType].uploaded) {
      button.innerHTML = '<i class="fas fa-sync-alt mr-2"></i> Update File';
    } else {
      button.innerHTML = '<i class="fas fa-upload mr-2"></i> Upload';
    }
  }
}

// Update document-specific progress bar
function updateDocumentProgress(docType, percentage) {
  const progressId = docType.toLowerCase().replace(/\s+/g, "-") + "-progress";
  const progressBarId =
    docType.toLowerCase().replace(/\s+/g, "-") + "-progress-bar";
  const progressTextId =
    docType.toLowerCase().replace(/\s+/g, "-") + "-progress-text";

  const progressElement = document.getElementById(progressId);
  const progressBar = document.getElementById(progressBarId);
  const progressText = document.getElementById(progressTextId);

  if (progressElement && progressBar && progressText) {
    // Show progress bar
    progressElement.classList.remove("hidden");

    // Update progress (clamped)
    const p = Math.max(0, Math.min(100, Number(percentage) || 0));
    progressBar.style.width = `${p}%`;
    progressText.textContent = `${Math.round(p)}%`;

    // Update global status
    window.uploadStatus[docType].progress = p;
    saveUploadStatus();

    // Hide progress when complete
    if (p >= 100) {
      setTimeout(() => {
        progressElement.classList.add("hidden");
        window.uploadStatus[docType].progress = 0;
        saveUploadStatus();
      }, 2000);
    }
  }
}

// Show progress for documents that are being updated
function showProgressForUpdate(docType) {
  if (window.uploadStatus[docType].uploaded) {
    updateDocumentProgress(docType, 0);
  }
}

// Initialize upload screen when loaded
function initUploadScreen(uploadType) {
  console.log("Initializing upload screen for:", uploadType);
  window.currentUploadType = uploadType;

  // Show progress if this is an update
  showProgressForUpdate(uploadType);

  const fileInput = document.getElementById("file-input");
  if (!fileInput) {
    console.error("File input element not found!");
    return;
  }

  // Remove any existing listeners to avoid duplicates
  fileInput.removeEventListener("change", handleFileSelect);

  // Add new listener
  fileInput.addEventListener("change", function (e) {
    console.log("File input changed");
    handleFileSelect(e);
  });

  setupDragAndDrop();
  resetUploadScreen(); // Reset any previous state
}

function setupDragAndDrop() {
  const dropArea = document.querySelector(".file-upload-area");
  if (!dropArea) return;

  ["dragenter", "dragover", "dragleave", "drop"].forEach((eventName) => {
    dropArea.addEventListener(eventName, preventDefaults, false);
  });

  function preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
  }

  ["dragenter", "dragover"].forEach((eventName) => {
    dropArea.addEventListener(eventName, highlight, false);
  });

  ["dragleave", "drop"].forEach((eventName) => {
    dropArea.addEventListener(eventName, unhighlight, false);
  });

  function highlight() {
    dropArea.style.borderColor = "#8f0000";
    dropArea.style.backgroundColor = "rgba(143, 0, 0, 0.05)";
  }

  function unhighlight() {
    dropArea.style.borderColor = "#d1d5db";
    dropArea.style.backgroundColor = "transparent";
  }

  dropArea.addEventListener("drop", handleDrop, false);

  function handleDrop(e) {
    const dt = e.dataTransfer;
    const files = dt.files;

    if (files.length > 0) {
      // Pass files directly to handler to avoid assigning to input.files
      handleFileSelect({ target: { files } });
    }
  }
}

function handleFileSelect(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) {
    console.log("No file selected");
    return;
  }

  console.log("Selected file:", file.name, file.type, file.size);
  window.selectedFile = file;

  // Validate file type
  const cfg = folderMap[window.currentUploadType];
  if (!cfg) {
    showAlert("error", "Invalid file type");
    resetUploadScreen();
    return;
  }
  const allowedTypes = cfg.allowedTypes;
  const allowedExtensions = cfg.allowedExtensions;
  const fileExtension = (
    file.name.substring(file.name.lastIndexOf(".")) || ""
  ).toLowerCase();

  if (
    !allowedTypes.includes(file.type) ||
    !allowedExtensions.includes(fileExtension)
  ) {
    showAlert(
      "error",
      `Invalid file type. Please upload a ${allowedExtensions.join(
        " or "
      )} file.`
    );
    resetUploadScreen();
    return;
  }

  // Validate file size (5MB limit)
  const maxSize = 5 * 1024 * 1024; // 5MB in bytes
  if (file.size > maxSize) {
    showAlert("error", "File size must be less than 5MB");
    resetUploadScreen();
    return;
  }

  // Hide upload prompt
  document.getElementById("upload-prompt").style.display = "none";

  // Show file preview container
  document.getElementById("file-preview-container").classList.remove("hidden");

  // Display file info
  displayFileInfo(file);

  // Show preview based on file type
  if (file.type.startsWith("image/")) {
    showImagePreview(file);
  } else {
    showDocumentPreview(file);
  }

  // Enable upload button
  const uploadButton = document.getElementById("upload-button");
  if (uploadButton) {
    uploadButton.disabled = false;
    // Update button text based on whether this is an update or new upload
    if (window.uploadStatus[window.currentUploadType].uploaded) {
      uploadButton.innerHTML =
        '<i class="fas fa-sync-alt mr-2"></i> Update File';
    } else {
      uploadButton.innerHTML = '<i class="fas fa-upload mr-2"></i> Upload';
    }
  }
}

function displayFileInfo(file) {
  document.getElementById("file-name-display").textContent = file.name;
  document.getElementById("file-size-display").textContent = formatFileSize(
    file.size
  );
  document.getElementById("file-tag-display").textContent = (
    file.type.split("/")?.[1] || "Unknown"
  ).toUpperCase();
  document.getElementById("file-info-section").classList.remove("hidden");
}

function showImagePreview(file) {
  const reader = new FileReader();
  reader.onload = function (e) {
    document.getElementById("preview-image").src = e.target.result;
    document.getElementById("image-preview").classList.remove("hidden");
  };
  reader.readAsDataURL(file);
}

function showDocumentPreview(file) {
  document.getElementById("document-name").textContent = file.name;
  document.getElementById("document-preview").classList.remove("hidden");
}

function formatFileSize(bytes) {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

function updateProgressBar(percentage) {
  const progressBar = document.getElementById("progress-bar");
  const progressText = document.getElementById("progress-text");
  const p = Math.max(0, Math.min(100, Number(percentage) || 0));

  if (progressBar && progressText) {
    progressBar.style.width = `${p}%`;
    progressText.textContent = `${Math.round(p)}%`;

    if (p > 0) {
      document.getElementById("progress-container")?.classList.remove("hidden");
    }
  }

  // Use unified helper if available
  if (typeof window.updateUploadProgress === "function") {
    try {
      window.updateUploadProgress(p);
    } catch (e) {}
  }

  // Also update document-specific progress
  if (window.currentUploadType) {
    updateDocumentProgress(window.currentUploadType, p);
  }
}

// Try upload up to 2 attempts
async function uploadWithRetry(filePath, file, options, attempts = 2) {
  let lastError = null;
  for (let i = 0; i < attempts; i++) {
    try {
      const { data, error } = await supabaseClient.storage
        .from("uploads")
        .upload(filePath, file, options);
      if (error) throw error;
      return { data };
    } catch (err) {
      lastError = err;
      console.warn(`Upload attempt ${i + 1} failed:`, err?.message || err);
      if (i < attempts - 1) {
        await new Promise((r) => setTimeout(r, 500));
      }
    }
  }
  return { error: lastError };
}

// Complete upload function with applicant folder structure
async function completeUpload() {
  if (!window.selectedFile) {
    showAlert("error", "Please select a file first");
    console.error("Upload attempted without selected file");
    return;
  }

  if (!window.currentUploadType) {
    showAlert("error", "No upload type specified");
    return;
  }

  if (!supabaseClient) {
    showAlert("error", "Upload system not ready. Please refresh the page.");
    return;
  }

  const {
    data: { user },
    error: authError,
  } = await supabaseClient.auth.getUser();
  if (authError || !user) {
    showAlert("error", "Please sign in to upload files");
    return;
  }

  const folderConfig = folderMap[window.currentUploadType];
  if (!folderConfig) {
    showAlert("error", "Invalid file type");
    return;
  }

  // Get the status element ID from your dashboard
  const statusId =
    window.currentUploadType.toLowerCase().replace(/\s+/g, "-") + "-status";
  const statusElement = document.getElementById(statusId);

  // Update upload button text
  const uploadButton = document.getElementById("upload-button");
  const isUpdate = window.uploadStatus[window.currentUploadType].uploaded;

  if (uploadButton) {
    uploadButton.innerHTML = isUpdate
      ? '<i class="fas fa-spinner fa-spin mr-2"></i> Updating...'
      : '<i class="fas fa-spinner fa-spin mr-2"></i> Uploading...';
    uploadButton.disabled = true;
  }

  // Show progress for the specific document
  updateDocumentProgress(window.currentUploadType, 0);

  try {
    // Get or create admission ID
    const admissionId = await ensureAdmissionId();
    if (!admissionId) {
      throw new Error("Could not determine admission ID");
    }

    // Use applicant folder structure
    const applicantFolder = `applicant_${admissionId}`;
    const documentFolder = `${applicantFolder}/${folderConfig.folder}`;

    // If this is an update, prefer upsert to avoid 404 window where file is deleted
    // but still referenced. We keep the same deterministic filename and overwrite it.
    // Note: For non-image PDFs this is still safe.

    // Generate sanitized unique filename
    const ext = getSafeExtension(window.selectedFile.name);
    let fileName;
    switch (window.currentUploadType) {
      case "2x2 Picture":
        fileName = `2x2${ext}`;
        break;
      case "Senior High Transcript":
        fileName = `transcript${ext}`;
        break;
      case "Good Moral":
        fileName = `good_moral${ext}`;
        break;
      case "Medical Certificate":
        fileName = `medical_certificate${ext}`;
        break;
      case "Birth Certificate":
        fileName = `birth_certificate${ext}`;
        break;
      default:
        fileName = `${cryptoRandomUuid()}${ext}`;
    }
    const filePath = `${documentFolder}/${fileName}`;

    // Upload file (progress events are not supported by supabase-js storage reliably)
    const { data: uploadData, error: uploadError } = await uploadWithRetry(
      filePath,
      window.selectedFile,
      {
        cacheControl: "0",
        upsert: true,
        contentType: window.selectedFile.type || undefined,
      },
      2
    );

    if (uploadError) throw uploadError;

    // Record the upload in the database
    try {
      const { error: dbError } = await supabaseClient
        .from("applicant_uploads")
        .upsert(
          {
            admission_id: admissionId,
            document_type: folderConfig.folder,
            file_path: filePath,
            uploaded_at: new Date().toISOString(),
          },
          {
            onConflict: "admission_id,document_type",
          }
        );

      if (dbError) {
        console.warn("Error recording upload in database:", dbError);
      }
    } catch (dbError) {
      console.warn("Exception recording upload in database:", dbError);
    }

    // Update status in dashboard
    if (statusElement) {
      statusElement.classList.remove("text-red-500");
      statusElement.classList.add("text-green-600");
      statusElement.innerHTML =
        '<i class="fas fa-check-circle mr-1"></i> Uploaded';
    }

    // Update upload status
    window.uploadStatus[window.currentUploadType].uploaded = true;
    window.uploadStatus[window.currentUploadType].progress = 100;
    saveUploadStatus();

    // Recompute completed requirements count
    window.completedRequirements = Object.keys(folderMap).filter(
      (docType) => window.uploadStatus[docType]?.uploaded
    ).length;

    // Update button text in dashboard
    updateButtonText(window.currentUploadType);

    // Update overall progress
    if (typeof updateProgress === "function") {
      updateProgress();
    }

    // Reflect final progress
    updateProgressBar(100);

    // Immediately refresh the relevant preview and links using public URLs + cache-busting
    try {
      let deterministicName = fileName; // already computed above per type
      const cacheBustedUrl = buildDocumentPublicUrl(admissionId, window.currentUploadType, deterministicName);

      if (cacheBustedUrl) {
        if (window.currentUploadType === "2x2 Picture") {
          const imgEls = [
            document.getElementById("submitted_2x2_photo"),
            document.getElementById("applicant-photo"),
            document.getElementById("applicant_2x2"),
            document.getElementById("profile_photo"),
            document.getElementById("mobile_profile_photo"),
          ];
          imgEls.forEach((el) => {
            if (el) {
              el.src = cacheBustedUrl;
              el.style.display = "block";
            }
          });
        } else {
          // Update anchor links if present
          const slugMap = {
            "Senior High Transcript": "transcript",
            "Good Moral": "good-moral",
            "Medical Certificate": "medical-certificate",
            "Birth Certificate": "psa",
          };
          const slug = slugMap[window.currentUploadType];
          if (slug) {
            const a = document.getElementById(`link-${slug}`);
            if (a) {
              a.href = cacheBustedUrl;
              a.target = "_blank";
              a.style.display = "inline";
              a.textContent = `View ${slug.replace(/-/g, " ")}`;
            }
          }
        }
      }
    } catch (e) {
      console.warn("Post-upload preview refresh failed:", e);
    }

    const actionText = isUpdate ? "updated" : "uploaded";
    showAlert(
      "success",
      `${window.currentUploadType} ${actionText} successfully!`
    );

    // Trigger global refresh routines if available
    try { if (typeof refreshApplicantDocuments === "function") await refreshApplicantDocuments(); } catch {}
    try { if (window.currentUser?.email && typeof fetchApplicantStatus === "function") fetchApplicantStatus(window.currentUser.email); } catch {}

    // Close upload screen after successful upload
    if (typeof hideUploadScreen === "function") {
      hideUploadScreen();
    }
  } catch (error) {
    console.error(`Error uploading ${window.currentUploadType}:`, error);
    if (statusElement) {
      statusElement.innerHTML =
        '<i class="fas fa-times-circle mr-1"></i> Error';
    }
    showAlert("error", `Upload failed: ${error.message || "Unexpected error"}`);

    // Reset upload button
    if (uploadButton) {
      const isUpdateAgain =
        window.uploadStatus[window.currentUploadType].uploaded;
      uploadButton.innerHTML = isUpdateAgain
        ? '<i class="fas fa-sync-alt mr-2"></i> Update File'
        : '<i class="fas fa-upload mr-2"></i> Upload';
      uploadButton.disabled = false;
    }

    // Hide progress on error
    const progressId =
      window.currentUploadType.toLowerCase().replace(/\s+/g, "-") + "-progress";
    const progressElement = document.getElementById(progressId);
    if (progressElement) {
      progressElement.classList.add("hidden");
    }
  }
}

function showAlert(type, message) {
  const alertDiv = document.createElement("div");
  alertDiv.className = `fixed top-4 right-4 p-4 rounded-md shadow-md z-50 ${
    type === "success" ? "bg-green-500" : "bg-red-500"
  } text-white`;
  alertDiv.textContent = message;
  document.body.appendChild(alertDiv);

  setTimeout(() => {
    alertDiv.remove();
  }, 3000);
}

function resetUploadScreen() {
  // Reset file input
  const fileInput = document.getElementById("file-input");
  if (fileInput) fileInput.value = "";

  // Reset selected file
  window.selectedFile = null;

  // Hide previews and file info
  document.getElementById("file-preview-container")?.classList.add("hidden");
  document.getElementById("image-preview")?.classList.add("hidden");
  document.getElementById("document-preview")?.classList.add("hidden");
  document.getElementById("file-info-section")?.classList.add("hidden");
  document.getElementById("progress-container")?.classList.add("hidden");

  // Show upload prompt
  const uploadPrompt = document.getElementById("upload-prompt");
  if (uploadPrompt) uploadPrompt.style.display = "block";

  // Reset upload button
  const uploadButton = document.getElementById("upload-button");
  if (uploadButton) {
    uploadButton.disabled = true;
    // Set button text based on upload status
    if (
      window.currentUploadType &&
      window.uploadStatus[window.currentUploadType].uploaded
    ) {
      uploadButton.innerHTML =
        '<i class="fas fa-sync-alt mr-2"></i> Update File';
    } else {
      uploadButton.innerHTML = '<i class="fas fa-upload mr-2"></i> Upload';
    }
  }

  // Reset progress bar
  updateProgressBar(0);
}

// Enhanced initialization that checks Supabase on load
async function initializeUploadSystem() {
  console.log("Initializing upload system...");

  // Wait for Supabase client to be ready
  const waitUntil = Date.now() + 3000; // up to 3 seconds
  while (!supabaseClient && Date.now() < waitUntil) {
    await new Promise((r) => setTimeout(r, 100));
    if (
      window.supabase &&
      typeof window.supabase.createClient === "function" &&
      !supabaseClient
    ) {
      try {
        supabaseClient = window.supabase.createClient(supabaseUrl, supabaseKey);
        window.supabaseClient = supabaseClient;
      } catch (e) {
        console.error("Late init of Supabase client failed:", e);
      }
    }
  }

  if (!supabaseClient) {
    console.error("Supabase client unavailable. Initialization aborted.");
    loadUploadStatusFromLocalStorage();
    return;
  }

  // Proceed with status load and admission check
  try {
    await loadUploadStatus();
    await startAdmissionCheck();
    console.log("Upload system initialized successfully");
  } catch (error) {
    console.error("Error initializing upload system:", error);
    // Fallback to localStorage
    loadUploadStatusFromLocalStorage();
  }
}

// Load upload status when the script loads (single initializer)
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initializeUploadSystem);
} else {
  initializeUploadSystem();
}

// Make functions available globally
window.initUploadScreen = initUploadScreen;
window.completeUpload = completeUpload;
window.resetUploadScreen = resetUploadScreen;
window.loadUploadStatus = loadUploadStatus;
window.saveUploadStatus = saveUploadStatus;
window.updateButtonText = updateButtonText;
window.updateDocumentProgress = updateDocumentProgress;
window.checkExistingFiles = checkExistingFiles;
window.getAdmissionIdForUser = getAdmissionIdForUser;
window.ensureAdmissionId = ensureAdmissionId;
