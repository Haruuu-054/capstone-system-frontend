document.addEventListener("DOMContentLoaded", function () {
  console.log("=== Main.js initializing (Lucide-safe version) ===");

  // Initialize Lucide icons ONCE at startup
  if (typeof lucide !== "undefined" && lucide.createIcons) {
    try {
      lucide.createIcons();
      console.log("✅ Lucide icons initialized");
    } catch (e) {
      console.warn("⚠️ Lucide initialization failed:", e.message);
    }
  } else {
    console.warn("⚠️ Lucide not available");
  }

  // Get DOM elements
  const sidebarLinks = document.querySelectorAll(".sidebar-item");
  const contentContainer = document.getElementById("content-container");
  const backButton = document.getElementById("backButton");

  console.log(`Found ${sidebarLinks.length} sidebar links`);
  console.log(
    "Content container:",
    contentContainer ? "✅ Found" : "❌ NOT FOUND"
  );
  console.log("Back button:", backButton ? "✅ Found" : "❌ NOT FOUND");

  // Critical check - cannot proceed without content container
  if (!contentContainer) {
    console.error("❌ CRITICAL ERROR: content-container not found!");
    alert(
      "ERROR: Content container not found. Please check index.html structure."
    );
    return;
  }

  // Load default screen (Dashboard)
  console.log("🚀 Loading default screen: dashboard");
  loadScreen("dashboard")
    .then(() => {
      console.log("✅ Dashboard loaded successfully");
      if (window.fetchDashboardStats) {
        console.log("Calling fetchDashboardStats...");
        window.fetchDashboardStats();
      } else {
        console.warn("⚠️ fetchDashboardStats not available");
      }
    })
    .catch((error) => {
      console.error("❌ Failed to load dashboard:", error);
    });

  // Add event listeners to sidebar links
  sidebarLinks.forEach((link, index) => {
    const target = link.getAttribute("data-target");
    console.log(`  Sidebar ${index + 1}: ${target}`);

    link.addEventListener("click", function (e) {
      e.preventDefault();

      console.log(`\n=== Sidebar clicked: ${target} ===`);

      // Remove active class from all links
      sidebarLinks.forEach((l) => l.classList.remove("active-item"));

      // Add active class to clicked link
      this.classList.add("active-item");

      // Get target screen from data attribute
      const screenName = target.replace("Screen", "").toLowerCase();
      console.log(`Loading screen: ${screenName}`);

      // Load the corresponding screen
      loadScreen(screenName)
        .then(() => {
          console.log(`✅ ${screenName} loaded, initializing...`);
          initializeScreen(screenName);
        })
        .catch((error) => {
          console.error(`❌ Failed to load ${screenName}:`, error);
        });

      // Show back button for non-dashboard screens
      if (screenName !== "dashboard") {
        if (backButton) backButton.classList.remove("hidden");
      } else {
        if (backButton) backButton.classList.add("hidden");
      }
    });
  });

  // Back button functionality
  if (backButton) {
    backButton.addEventListener("click", function () {
      console.log("🔙 Back button clicked");

      // Set dashboard as active
      sidebarLinks.forEach((l) => l.classList.remove("active-item"));
      const dashboardLink = document.querySelector(
        '[data-target="dashboardScreen"]'
      );
      if (dashboardLink) {
        dashboardLink.classList.add("active-item");
      }

      // Load dashboard
      loadScreen("dashboard").then(() => {
        if (window.fetchDashboardStats) window.fetchDashboardStats();
      });

      // Hide back button
      this.classList.add("hidden");
    });
  }

  // Function to load screen content
  async function loadScreen(screenName) {
    console.log(`\n📄 loadScreen("${screenName}") called`);

    if (!contentContainer) {
      console.error("❌ Content container not available!");
      return;
    }

    try {
      // Show loading state
      console.log("  Showing loading spinner...");
      contentContainer.innerHTML = `
        <div class="flex items-center justify-center h-64">
          <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </div>
      `;

      // Construct URL
      const url = `${screenName}.html`;
      console.log(`  Fetching: ${url}`);

      // Load the screen content
      const response = await fetch(url);
      console.log(
        `  Response status: ${response.status} (${
          response.ok ? "OK" : "FAILED"
        })`
      );

      if (!response.ok) {
        throw new Error(
          `HTTP ${response.status}: Failed to load ${screenName}.html`
        );
      }

      const content = await response.text();
      console.log(
        `  Content received: ${content.length} bytes (${(
          content.length / 1024
        ).toFixed(2)} KB)`
      );

      if (content.length === 0) {
        throw new Error(`${screenName}.html is empty`);
      }

      // Set content directly
      console.log("  Setting innerHTML...");
      contentContainer.innerHTML = content;
      console.log(`  ✅ Loaded ${screenName}.html`);

      // Wait for DOM to be ready
      await new Promise((resolve) => setTimeout(resolve, 50));

      // Execute scripts in the loaded content
      const scripts = contentContainer.querySelectorAll("script");
      console.log(`  Found ${scripts.length} script(s) to execute`);

      for (let i = 0; i < scripts.length; i++) {
        const script = scripts[i];
        const newScript = document.createElement("script");

        if (script.src) {
          console.log(`    Executing external script ${i + 1}: ${script.src}`);

          // External script - add cache busting for users.js
          newScript.src = script.src;
          if (script.src.includes("users.js")) {
            newScript.src = script.src + "?v=" + Date.now();
          }

          // Wait for external script to load
          await new Promise((resolve, reject) => {
            newScript.onload = () => {
              console.log(`      ✅ Script loaded`);
              resolve();
            };
            newScript.onerror = (error) => {
              console.error(`      ❌ Script failed to load:`, error);
              reject(error);
            };
            document.body.appendChild(newScript);
          });
        } else {
          console.log(
            `    Executing inline script ${i + 1} (${
              script.textContent.length
            } chars)`
          );

          // Inline script
          newScript.textContent = script.textContent;
          document.body.appendChild(newScript);
          console.log(`      ✅ Inline script executed`);
        }

        script.remove();
      }

      // NOTE: We don't re-initialize Lucide icons here to avoid errors
      // Icons are initialized once at page load and that's sufficient
      console.log(
        "  ℹ️  Skipping icon re-initialization (icons already loaded)"
      );

      console.log(`✅ ${screenName} screen fully loaded\n`);
      return content;
    } catch (error) {
      console.error(`❌ Error loading ${screenName}:`, error);
      console.error("  Error details:", {
        name: error.name,
        message: error.message,
        stack: error.stack,
      });

      contentContainer.innerHTML = `
        <div class="flex items-center justify-center h-64">
          <div class="text-center max-w-md p-6">
            <div class="text-red-400 text-6xl mb-4">⚠️</div>
            <h2 class="text-xl font-bold text-gray-800 mb-2">Error loading ${screenName}</h2>
            <p class="text-gray-600 mb-4">${error.message}</p>
            <button onclick="location.reload()" class="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">
              Reload Page
            </button>
          </div>
        </div>
      `;
      throw error;
    }
  }

  // Function to initialize screen functionality
  async function initializeScreen(screenName) {
    console.log(`\n🔧 initializeScreen("${screenName}") called`);

    try {
      // First, call data-fetching functions if available
      console.log("  Checking for data fetch functions...");

      switch (screenName) {
        case "dashboard":
          console.log("  Fetching dashboard stats...");
          if (window.fetchDashboardStats) {
            window.fetchDashboardStats();
          } else {
            console.warn("  ⚠️ fetchDashboardStats not available");
          }
          break;

        case "admission":
          console.log("  Loading applicants data...");
          if (window.loadApplicants) {
            window.loadApplicants();
          } else {
            console.warn("  ⚠️ loadApplicants not available");
          }
          break;

        case "enrolment":
          console.log("  Initializing enrolment data...");
          if (window.initEnrollmentScreen) {
            window.initEnrollmentScreen();
          } else if (window.fetchEnrollmentPeriod) {
            window.fetchEnrollmentPeriod();
          } else {
            console.warn("  ⚠️ No enrollment functions available");
          }
          break;

        case "users":
          console.log("  Initializing users screen...");
          if (window.initUsersScreen) {
            window.initUsersScreen();
          } else {
            console.warn("  ⚠️ initUsersScreen not available");
          }
          break;

        // ... rest of your cases ...
      }

      // Then call UI-specific init
      console.log("  Setting up UI-specific initialization...");
      switch (screenName) {
        case "dashboard":
          initializeDashboard();
          break;
        case "admission":
          initializeAdmission();
          break;
        case "enrolment":
          initializeEnrolment();
          break;
        case "studentmanagement":
          initializeStudentManagement();
          break;
        case "users":
          initializeUsers();
          break;
        default:
          console.log(`  No UI initialization for ${screenName}`);
      }

      console.log(`✅ ${screenName} initialization complete\n`);
    } catch (error) {
      console.error(`❌ Error initializing ${screenName}:`, error);
    }
  }

  // Dashboard-specific initialization
  function initializeDashboard() {
    console.log("    Setting up dashboard UI...");

    const tabButtons = document.querySelectorAll(".tab-btn");
    const tabContents = document.querySelectorAll(".tab-content");

    console.log(
      `    Found ${tabButtons.length} tab buttons, ${tabContents.length} tab contents`
    );

    tabButtons.forEach((button) => {
      button.addEventListener("click", function () {
        const tabId = this.getAttribute("data-tab");

        tabButtons.forEach((btn) => btn.classList.remove("active"));
        tabContents.forEach((content) => content.classList.remove("active"));

        this.classList.add("active");

        const targetContent = document.getElementById(`${tabId}-content`);
        if (targetContent) {
          targetContent.classList.add("active");
        }
      });
    });

    if (typeof initEnrollment === "function") {
      initEnrollment();
    }

    console.log("    ✅ Dashboard UI initialized");
  }

  // Admission-specific initialization
  function initializeAdmission() {
    console.log("    Setting up admission UI...");

    const searchInput = document.getElementById("search-input");
    if (searchInput) {
      searchInput.addEventListener("input", function (e) {
        if (window.filterApplicants) window.filterApplicants(e.target.value);
      });
      console.log("    ✅ Search input listener added");
    } else {
      console.warn("    ⚠️ Search input not found");
    }

    if (typeof ApplicantViewer === "function") {
      window._admissionViewer = new ApplicantViewer();
      console.log("    ✅ ApplicantViewer created");
    } else {
      console.warn("    ⚠️ ApplicantViewer not available");
    }
  }

  // Enrollment-specific initialization
  function initializeEnrolment() {
    console.log("    Setting up enrolment UI...");

    // Initialize enrollment period functionality
    if (window.initEnrollmentScreen) {
      console.log("    Calling initEnrollmentScreen...");
      window.initEnrollmentScreen();
    }

    // Load enrollment data once the screen loads
    if (window.loadEnrollmentData) {
      console.log("    Loading enrollment counts and student data...");
      window.loadEnrollmentData();
    } else if (window.loadEnrolleesList) {
      console.log("    Fallback: loadEnrolleesList found, calling it...");
      window.loadEnrolleesList();
    } else {
      console.warn("    ⚠️ No enrollment data function found!");
    }

    // Setup View Enrollments button handler
    const viewEnrollmentsBtn = document.getElementById("viewEnrollmentsBtn");
    if (viewEnrollmentsBtn) {
      console.log("    ✅ View Enrollments button found");
      viewEnrollmentsBtn.addEventListener("click", function () {
        console.log("    View Enrollments clicked");

        const enrolmentScreen = document.getElementById("enrolmentScreen");
        const enrolleesListScreen = document.getElementById(
          "enrolleesListScreen"
        );

        console.log("    enrolmentScreen:", !!enrolmentScreen);
        console.log("    enrolleesListScreen:", !!enrolleesListScreen);

        if (enrolmentScreen && enrolleesListScreen) {
          enrolmentScreen.classList.add("hidden");
          enrolleesListScreen.classList.remove("hidden");

          if (window.loadEnrollmentData) {
            window.loadEnrollmentData();
          }
        } else {
          console.error("    ❌ Enrollment screens not found in DOM");
        }
      });
    } else {
      console.warn("    ⚠️ View Enrollments button not found");
    }

    // Setup Back to Enrollment button handler
    const backToEnrollmentBtn = document.getElementById("backToEnrollmentBtn");
    if (backToEnrollmentBtn) {
      console.log("    ✅ Back to Enrollment button found");
      backToEnrollmentBtn.addEventListener("click", function () {
        console.log("    Back to Enrollment clicked");

        const enrolmentScreen = document.getElementById("enrolmentScreen");
        const enrolleesListScreen = document.getElementById(
          "enrolleesListScreen"
        );

        if (enrolmentScreen && enrolleesListScreen) {
          enrolmentScreen.classList.remove("hidden");
          enrolleesListScreen.classList.add("hidden");
        }
      });
    } else {
      console.warn("    ⚠️ Back to Enrollment button not found");
    }

    console.log("    ✅ Enrolment UI initialized");
  }

  // Student Management specific initialization
  function initializeStudentManagement() {
    console.log("    Setting up student management UI...");

    if (window.studentMgmt) {
      window.studentMgmt.init();
      console.log("    ✅ studentMgmt initialized");
    } else {
      console.error("    ❌ studentMgmt object not found");
    }
  }

  // Users-specific initialization
  function initializeUsers() {
    console.log("    ✅ Users screen UI initialized (data already loaded)");
  }

  // Logout button functionality
  const logoutButton = document.getElementById("logoutButton");
  if (logoutButton) {
    logoutButton.addEventListener("click", function () {
      console.log("Logout button clicked");
      if (confirm("Are you sure you want to log out?")) {
        window.location.href = "/paynroll_login.html";
      }
    });
    console.log("✅ Logout button initialized");
  } else {
    console.warn("⚠️ Logout button not found");
  }

  // Global search functionality
  const searchInput = document.querySelector(
    'input[type="text"][placeholder="Search..."]'
  );
  if (searchInput) {
    searchInput.addEventListener("input", function (e) {
      console.log("Global Search:", e.target.value);
    });
  }

  console.log("\n✅ Main.js initialization complete\n");
});

// === Dashboard Data Fetch Function ===
window.fetchDashboardStats = async function () {
  console.log("📊 Fetching dashboard statistics...");

  const enrolledCountElement = document.getElementById("enrolledCount");

  try {
    const response = await fetch("http://localhost:3000/enrolled");
    if (!response.ok)
      throw new Error("Failed to fetch enrolled student count.");

    const data = await response.json();

    // Use `data.count` since that's what your API returns
    enrolledCountElement.textContent = (data.count || 0).toLocaleString();

    console.log("✅ Dashboard stats updated successfully:", data.count);
  } catch (error) {
    console.error("❌ Error fetching dashboard stats:", error);
    if (enrolledCountElement) enrolledCountElement.textContent = "—";
  }
};